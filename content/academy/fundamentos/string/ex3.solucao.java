import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        String senha = sc.nextLine();
        String confirmacao = sc.nextLine();
        // equals compara o TEXTO; == compararia os objetos
        System.out.println("Senhas iguais: " + senha.equals(confirmacao));
        // uma comparação já é um boolean
        System.out.println("Tamanho ok: " + (senha.length() >= 8));
    }
}
