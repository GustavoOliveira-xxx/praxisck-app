import java.util.Scanner;

public class Main {
    static boolean temTamanho(String s) {
        return true;
    }

    static boolean temMaiuscula(String s) {
        return true;
    }

    static boolean temDigito(String s) {
        return true;
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        String senha = sc.nextLine();
        if (temTamanho(senha) && temMaiuscula(senha) && temDigito(senha)) {
            System.out.println("Senha forte");
        }
    }
}
