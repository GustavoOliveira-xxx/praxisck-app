import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int a = sc.nextInt();
        int b = sc.nextInt();
        int c = sc.nextInt();
        int maior = a;          // começa com o primeiro (funciona com negativos)
        if (b > maior) {
            maior = b;
        }
        if (c > maior) {        // ifs separados: cada um compara com o maior até agora
            maior = c;
        }
        System.out.println("Maior: " + maior);
    }
}
